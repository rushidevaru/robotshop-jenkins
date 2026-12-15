(function(angular) {
    'use strict';

    var robotshop = angular.module('robotshop', ['ngRoute']);

    // Share user between controllers and restore the profile after refresh.
    robotshop.factory('currentUser', function() {
        var savedUser = {};

        try {
            savedUser = JSON.parse(localStorage.getItem('robotshopUser') || '{}');
        } catch (e) {
            savedUser = {};
        }

        var data = {
            uniqueid: savedUser.name || '',
            user: savedUser.name ? savedUser : {},
            cart: {
                total: 0
            }
        };

        data.saveUser = function(user) {
            data.user = {
                name: user.name,
                email: user.email
            };

            data.uniqueid = user.name;

            localStorage.setItem('robotshopUser', JSON.stringify(data.user));
        };

        // Clear the login session without deleting the user's saved cart.
        data.logout = function() {
            localStorage.removeItem('robotshopUser');

            data.user = {};
            data.uniqueid = '';

            data.cart = {
                total: 0
            };
        };

        return data;
    });

    robotshop.config(['$routeProvider', '$locationProvider', ($routeProvider, $locationProvider) => {
        $routeProvider.when('/', {
            templateUrl: 'splash.html',
            controller: 'shopform'
        }).when('/search/:text', {
            templateUrl: 'search.html',
            controller: 'searchform'
        }).when('/product/:sku', {
            templateUrl: 'product.html',
            controller: 'productform'
        }).when('/login', {
            templateUrl: 'login.html',
            controller: 'loginform'
        }).when('/cart', {
            templateUrl: 'cart.html',
            controller: 'cartform'
        }).when('/shipping', {
            templateUrl: 'shipping.html',
            controller: 'shipform'
        }).when('/payment', {
            templateUrl: 'payment.html',
            controller: 'paymentform'
        }).otherwise({
            redirectTo: '/'
        });

        $locationProvider.html5Mode(true);
    }]);

    robotshop.run(function($rootScope, $templateCache) {
        $rootScope.$on('$viewContentLoaded', function() {
            console.log('>>> clearing cache');
            $templateCache.removeAll();
        });

        $rootScope.$on('$routeChangeSuccess', (event, next, current) => {
            if(typeof ineum !== 'undefined') {
                ineum('page', next.loadedTemplateUrl);
            }
        });
    });

    robotshop.controller('shopform', function($scope, $http, $location, currentUser) {
        $scope.data = {};
        $scope.currentUser = currentUser;

        $scope.logout = function() {
            currentUser.logout();

            $scope.data.cart = currentUser.cart;
            $scope.data.uniqueid = '';

            // Navigate to the login page after logout.
            $location.path('/login');

            // Generate a new anonymous ID for the guest session.
            getUniqueid().then((id) => {
                currentUser.uniqueid = id;
                $scope.data.uniqueid = id;
                $scope.$applyAsync();
            }).catch((e) => {
                console.log('Unable to generate guest ID:', e);
            });
        };

        $scope.data.uniqueid = 'foo';
        $scope.data.categories = [];
        $scope.data.products = {};
        $scope.data.searchText = '';
        $scope.data.cart = {
            total: 0
        };

        $scope.getProducts = function(category) {
            if($scope.data.products[category]) {
                $scope.data.products[category] = null;
            } else {
                $http({
                    url: '/api/catalogue/products/' + category,
                    method: 'GET'
                }).then((res) => {
                    $scope.data.products[category] = res.data;
                }).catch((e) => {
                    console.log('ERROR', e);
                });
            }
        };

        $scope.search = function() {
            if($scope.data.searchText) {
                $location.url('/search/' + $scope.data.searchText);
                $scope.data.searchText = '';
            }
        };

        function getCategories() {
            $http({
                url: '/api/catalogue/categories',
                method: 'GET'
            }).then((res) => {
                $scope.data.categories = res.data;
                console.log('categories loaded');
            }).catch((e) => {
                console.log('ERROR', e);
            });
        }

        function getUniqueid() {
            return new Promise((resolve, reject) => {
                $http({
                    url: '/api/user/uniqueid',
                    method: 'GET'
                }).then((res) => {
                    resolve(res.data.uuid);
                }).catch((e) => {
                    console.log('ERROR', e);
                    reject(e);
                });
            });
        }

        console.log('shopform starting...');
        getCategories();

        if(!currentUser.uniqueid) {
            console.log('generating uniqueid');

            getUniqueid().then((id) => {
                $scope.data.uniqueid = id;
                currentUser.uniqueid = id;

                if(typeof ineum !== 'undefined') {
                    ineum('user', id);
                    ineum('meta', 'environment', 'production');
                    ineum('meta', 'variant', 'normal price');
                }
            }).catch((e) => {
                console.log('ERROR', e);
            });
        } else {
            $scope.data.uniqueid = currentUser.uniqueid;
        }

        $scope.$watch(() => {
            return currentUser.uniqueid;
        }, (newVal, oldVal) => {
            if(newVal !== oldVal) {
                $scope.data.uniqueid = currentUser.uniqueid;

                if(typeof ineum !== 'undefined') {
                    if(currentUser.uniqueid &&
                       !currentUser.uniqueid.startsWith('anonymous') &&
                       currentUser.user.name) {
                        console.log('Setting user details', currentUser);

                        ineum(
                            'user',
                            currentUser.uniqueid,
                            currentUser.user.name,
                            currentUser.user.email
                        );
                    }
                }
            }
        });

        $scope.$watch(() => {
            return currentUser.cart.total;
        }, (newVal, oldVal) => {
            if(newVal !== oldVal) {
                $scope.data.cart = currentUser.cart;
            }
        });
    });

    robotshop.controller('searchform', function($scope, $http, $routeParams) {
        $scope.data = {};
        $scope.data.searchResults = [];

        function search(text) {
            if(text) {
                $http({
                    url: '/api/catalogue/search/' + text,
                    method: 'GET'
                }).then((res) => {
                    console.log('search results', res.data);
                    $scope.data.searchResults = res.data;
                }).catch((e) => {
                    console.log('ERROR', e);
                });
            }
        }

        var text = $routeParams.text;
        console.log('search init with', text);
        search(text);
    });

    robotshop.controller('productform', function($scope, $http, $routeParams, $timeout, currentUser) {
        $scope.data = {};
        $scope.data.message = ' ';
        $scope.data.product = {};
        $scope.data.rating = {};
        $scope.data.rating.avg_rating = 0;
        $scope.data.quantity = 1;

        $scope.addToCart = function() {
            var url = '/api/cart/add/' + currentUser.uniqueid + '/' +
                $scope.data.product.sku + '/' + $scope.data.quantity;

            console.log('addToCart', url);

            $http({
                url: url,
                method: 'GET'
            }).then((res) => {
                console.log('cart', res.data);
                currentUser.cart = res.data;
                $scope.data.message = 'Added to cart';
                $timeout(clearMessage, 3000);
            }).catch((e) => {
                console.log('ERROR', e);
                $scope.data.message = 'ERROR ' + e;
                $timeout(clearMessage, 3000);
            });
        };

        $scope.rateProduct = function(score) {
            console.log('rate product', $scope.data.product.sku, score);

            var url = '/api/ratings/api/rate/' +
                $scope.data.product.sku + '/' + score;

            $http({
                url: url,
                method: 'PUT'
            }).then((res) => {
                $scope.data.message = 'Thank you for your feedback';
                $timeout(clearMessage, 3000);
                loadRating($scope.data.product.sku);
            }).catch((e) => {
                console.log('ERROR', e);
            });
        };

        $scope.glowstan = function(vote, val) {
            console.log('glowstan', vote);

            var idx = vote;

            while(idx > 0) {
                document.getElementById('vote-' + idx).style.opacity = val;
                idx--;
            }
        };

        function loadProduct(sku) {
            $http({
                url: '/api/catalogue/product/' + sku,
                method: 'GET'
            }).then((res) => {
                $scope.data.product = res.data;
            }).catch((e) => {
                console.log('ERROR', e);
            });
        }

        function loadRating(sku) {
            $http({
                url: '/api/ratings/api/fetch/' + sku,
                method: 'GET'
            }).then((res) => {
                $scope.data.rating = res.data;
            }).catch((e) => {
                console.log('ERROR', e);
            });
        }

        function clearMessage() {
            console.log('clear message');
            $scope.data.message = ' ';
        }

        loadProduct($routeParams.sku);
        loadRating($routeParams.sku);
    });

    robotshop.controller('cartform', function($scope, $http, $location, currentUser) {
        $scope.data = {};
        $scope.data.cart = {};
        $scope.data.cart.total = 0;
        $scope.data.uniqueid = currentUser.uniqueid;

        $scope.buy = function() {
            $location.url('/shipping');
        };

        $scope.change = function(sku, qty) {
            var url = '/api/cart/update/' + $scope.data.uniqueid + '/' + sku + '/' + qty;

            console.log('change', url);

            $http({
                url: url,
                method: 'GET'
            }).then((res) => {
                $scope.data.cart = res.data;
                currentUser.cart = res.data;
            }).catch((e) => {
                console.log('ERROR', e);
            });
        };

        function loadCart(id) {
            $http({
                url: '/api/cart/cart/' + id,
                method: 'GET'
            }).then((res) => {
                var cart = res.data;

                if(cart.items && cart.items.length > 0 &&
                   cart.items[cart.items.length - 1].sku == 'SHIP') {
                    $http({
                        url: '/api/cart/update/' + id + '/SHIP/0',
                        method: 'GET'
                    }).then((res) => {
                        currentUser.cart = res.data;
                        $scope.data.cart = res.data;
                    }).catch((e) => {
                        console.log('ERROR', e);
                    });
                } else {
                    $scope.data.cart = cart;
                    currentUser.cart = cart;
                }
            }).catch((e) => {
                console.log('ERROR', e);
            });
        }

        loadCart($scope.data.uniqueid);
        console.log('cart init');
    });

    robotshop.controller('shipform', function($scope, $http, $location, currentUser) {
        $scope.data = {};
        $scope.data.countries = [];
        $scope.data.selectedCountry = '';
        $scope.data.selectedLocation = '';
        $scope.data.disableCity = true;
        $scope.data.disableCalc = true;
        $scope.data.shipping = '';

        $scope.calcShipping = function() {
            console.log('calc uuid', uuid);

            $http({
                url: '/api/shipping/calc/' + uuid,
                method: 'GET'
            }).then((res) => {
                console.log('shipping data', res.data);
                $scope.data.shipping = res.data;
                $scope.data.shipping.location =
                    $scope.data.selectedCountry.name + ' ' + autoLocation;
            }).catch((e) => {
                console.log('ERROR', e);
            });
        };

        $scope.confirmShipping = function() {
            console.log('shipping confirmed');

            $http({
                url: '/api/shipping/confirm/' + currentUser.uniqueid,
                method: 'POST',
                data: $scope.data.shipping
            }).then((res) => {
                console.log('confirm cart', res.data);
                currentUser.cart = res.data;
                $location.url('/payment');
            }).catch((e) => {
                console.log('ERROR', e);
            });
        };

        $scope.countryChanged = function() {
            console.log('selected', $scope.data.selectedCountry);

            if($scope.data.selectedCountry) {
                $scope.data.disableCity = false;
            }

            $scope.data.selectedLocation = '';
            $scope.data.disableCalc = true;
            $scope.data.shipping = '';
        };

        var autoLocation;
        var uuid;

        function loadCodes() {
            $http({
                url: '/api/shipping/codes',
                method: 'GET'
            }).then((res) => {
                $scope.data.countries = res.data;
            }).catch((e) => {
                console.log('ERROR', e);
            });
        }

        function buildauto() {
            autoLocation = new autoComplete({
                selector: 'input[id=location]',

                source: (term, suggest) => {
                    console.log('autocomplete', term);
                    $scope.data.disableCalc = true;

                    $http({
                        url: '/api/shipping/match/' +
                            $scope.data.selectedCountry.code + '/' + term,
                        method: 'GET'
                    }).then((res) => {
                        console.log('suggest', res.data);
                        suggest(res.data);
                    }).catch((e) => {
                        console.log('ERROR', e);
                    });
                },

                renderItem: (item, search) => {
                    console.log('render', item, search);

                    return '<div class="autocomplete-suggestion" loc-uuid="' +
                        item.uuid + '" data-val="' + item.name + '">' +
                        item.name + '</div>';
                },

                onSelect: (e, term, item) => {
                    console.log('select', term, item);

                    uuid = item.getAttribute('loc-uuid');
                    autoLocation = item.getAttribute('data-val');

                    $scope.data.disableCalc = false;
                    $scope.data.shipping = '';
                    $scope.$apply();
                }
            });
        }

        console.log('shipform init');
        loadCodes();
        buildauto();
    });

    robotshop.controller('paymentform', function($scope, $http, $timeout, $location, currentUser) {
        $scope.data = {};
        $scope.data.message = ' ';
        $scope.data.buttonDisabled = false;
        $scope.data.cont = false;
        $scope.data.uniqueid = currentUser.uniqueid;
        $scope.data.cart = currentUser.cart;

        $scope.pay = function() {
            if($scope.data.buttonDisabled) {
                return;
            }

            $scope.data.buttonDisabled = true;
            $scope.data.message = 'Processing your demo payment...';

            // Demo checkout: clear this user's cart from Redis.
            $http({
                url: '/api/cart/cart/' + encodeURIComponent($scope.data.uniqueid),
                method: 'DELETE'
            }).then((res) => {
                console.log('Demo cart cleared:', res.data);

                $scope.data.message =
                    'Demo Payment Successful! Thank you for your order.';

                $scope.data.cart = {
                    total: 0,
                    tax: 0,
                    items: []
                };

                currentUser.cart = $scope.data.cart;
                $scope.data.cont = true;

                $timeout(function() {
                    $location.path('/');
                }, 3000);
            }).catch((e) => {
                console.log('ERROR clearing cart', e);
                $scope.data.message =
                    'Demo checkout failed. Please try again.';
                $scope.data.buttonDisabled = false;
            });
        };

        console.log('paymentform init');
    });

    robotshop.controller('loginform', function($scope, $http, currentUser) {
        $scope.data = {};
        $scope.data.loginName = '';
        $scope.data.loginPassword = '';
        $scope.data.registerName = '';
        $scope.data.registerEmail = '';
        $scope.data.registerPassword = '';
        $scope.data.registerPassword2 = '';
        $scope.data.message = '';
        $scope.data.user = angular.copy(currentUser.user || {});
        $scope.data.orderHistory = [];

        $scope.login = function() {
            $scope.data.message = '';

            var loginName = ($scope.data.loginName || '').trim();
            var loginPassword = $scope.data.loginPassword || '';

            if(!loginName || !loginPassword) {
                $scope.data.message = 'Please enter your name and password';
                return;
            }

            $http({
                url: '/api/user/login',
                method: 'POST',
                data: {
                    name: loginName,
                    password: loginPassword
                }
            }).then((res) => {
                var oldId = currentUser.uniqueid;

                $scope.data.user = {
                    name: res.data.name,
                    email: res.data.email
                };

                $scope.data.loginPassword = '';
                currentUser.saveUser($scope.data.user);

                $http({
                    url: '/api/cart/rename/' + oldId + '/' + $scope.data.user.name,
                    method: 'GET'
                }).then((res) => {
                    console.log('cart moved OK');
                }).catch((e) => {
                    console.log('Cart rename response:', e.status);
                });

                loadHistory(currentUser.user.name);
            }).catch((e) => {
                console.log('Login failed:', e.status, e.data);

                var message = angular.isString(e.data) ? e.data : '';

                $scope.data.message = message ||
                    'Login failed. Please check your username and password.';

                $scope.data.loginPassword = '';
            });
        };

        $scope.register = function() {
            $scope.data.message = '';

            var name = ($scope.data.registerName || '').trim();
            var email = ($scope.data.registerEmail || '').trim();
            var password = ($scope.data.registerPassword || '').trim();
            var password2 = ($scope.data.registerPassword2 || '').trim();

            if(!name || !email || !password || !password2) {
                $scope.data.message = 'Please fill in all registration fields';
                return;
            }

            if(password !== password2) {
                $scope.data.message = 'Passwords do not match';
                $scope.data.registerPassword = '';
                $scope.data.registerPassword2 = '';
                return;
            }

            $http({
                url: '/api/user/register',
                method: 'POST',
                data: {
                    name: name,
                    email: email,
                    password: password
                }
            }).then((res) => {
                $scope.data.user = {
                    name: name,
                    email: email
                };

                $scope.data.registerPassword = '';
                $scope.data.registerPassword2 = '';

                currentUser.saveUser($scope.data.user);
                $scope.data.orderHistory = [];
            }).catch((e) => {
                console.log('Registration failed:', e.status, e.data);

                var message = angular.isString(e.data) ? e.data : '';

                $scope.data.message = message ||
                    'Registration failed. Please try again.';

                $scope.data.registerPassword = '';
                $scope.data.registerPassword2 = '';
            });
        };

        function loadHistory(id) {
            $scope.data.orderHistory = [];

            $http({
                url: '/api/user/history/' + encodeURIComponent(id),
                method: 'GET'
            }).then((res) => {
                $scope.data.orderHistory = res.data.history || [];
            }).catch((e) => {
                if(e.status === 404) {
                    $scope.data.orderHistory = [];
                    console.log('No previous orders found');
                } else {
                    console.log('ERROR loading order history', e);
                    $scope.data.message = 'Unable to load order history';
                }
            });
        }

        console.log('loginform init');

        if(!angular.equals(currentUser.user, {})) {
            $scope.data.user = currentUser.user;
            loadHistory(currentUser.user.name);
        }
    });

}) (window.angular);
